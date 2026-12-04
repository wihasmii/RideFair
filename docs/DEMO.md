# Demo Script — RideFair (Interview)

Use this to walk a reviewer through RideFair in ~10 minutes. Prefer **web** at `http://localhost:8081`.

Prerequisites: `npm run demo` from the repo root (see [README](../README.md) Quick start). Two browser profiles (or normal + incognito).

---

## 0. Cold open (30 seconds)

> “RideFair is a technical MVP for transparent rideshare economics. Riders and drivers see the same itemized fare, and after a mock payment capture you get a verification code — a hash of the receipt. It’s not a live TNC: payments are mocked, everything runs locally, and I pivoted from closed-beta plans because of regulatory constraints.”

Optional whiteboard: hybrid diagram in [ARCHITECTURE.md](ARCHITECTURE.md).

---

## 1. Bring-up (2 minutes)

Show `npm run demo`, then this checklist:

| Check | Command / URL |
|-------|----------------|
| Replica | `dfx ping` |
| Aggregator | `curl localhost:3001/health` |
| App | `http://localhost:8081` |
| Proxy GPS | `curl 'http://localhost:8081/gps/drivers/nearby?lat=38.9072&lon=-77.0369'` |

**Say:** “8081 is the CORS proxy — Expo’s 8082 alone will break ICP CBOR and GPS.”

---

## 2. Driver online (2 minutes)

1. Incognito → sign in as **driver** identity  
2. Switch to **Driver** mode (green)  
3. If needed: Apply to Drive / ensure approved (dev/manual)  
4. Set **Demo location** to **Near Dupont Circle** (driver chips are “near” a landmark; rider chips are the landmark itself)  
5. **Go Online**

**Say:** “Online publishes location to the aggregator over WebSocket. On web, demo location presets let two browsers on one laptop sit in different places. Matching is off-chain for cost; assignment is recorded on the ride canister.”

---

## 3. Rider request + authorize (2 minutes)

1. Other browser profile → **rider** identity  
2. Set **Demo location** to **Dupont Circle**  
3. Set dropoff, confirm ride  

**Say:** “Before matching we authorize a hold on estimated fare plus about 20% — authorize early so we don’t match a free ride. Capture happens later inside complete. The map is Mapbox on web. Navigate to pickup starts at the driver’s demo location; navigate to dropoff starts at the rider’s pickup.”

Watch for waiting / matched state.

---

## 4. Accept → complete (2 minutes)

Driver:

1. Incoming ride → **Accept**  
2. Navigate (system maps) optional  
3. **Start** near pickup → **Complete** at dropoff  

**Say:** “completeRide recalculates fare from distance/duration, then calls capture. If capture fails, the ride still completes and payment is marked failed — better UX than trapping the driver.”

---

## 5. Receipt + history (2 minutes)

Both sides:

1. **ReceiptScreen** — identical totals, RideFair fee 10%, driver earnings  

2. Driver callout vs industry take (if driver mode)  
3. **Copy verification code** / expand proof / **Share receipt**  
4. Home → **Past rides** / **Ride history** → reopen receipt  

**Say:** “History uses getMyRides with a user index; getRide is participant-only.”

---

## 6. Deep dive options (pick one, 2 minutes)

### Payments (backend lean)

- `payment_canister` rails; mock vs `#stripe` stub  
- Inter-canister gate on match/start  
- Point at [`docs/CANISTER_API_TOUR.md`](CANISTER_API_TOUR.md) + [`ridefair-canisters/docs/smoke_tests.md`](../ridefair-canisters/docs/smoke_tests.md)

### Matching

- B1 client orchestrator vs deferred B2  
- “What I’d build next: accept timeout + next driver + push”

### Maps bundling

- `Map.native.tsx` / `Map.web.tsx` so web doesn’t load Mapbox native  

---

## 7. Close (30 seconds)

> “If I had two more weeks: Stripe test mode, push for driver offers, and a hosted aggregator. I intentionally skipped Checkr and TestFlight cohorts — wrong success bar for a portfolio MVP.”

---

## Failure modes to mention (if asked)

| Symptom | Cause | Fix |
|---------|-------|-----|
| CBOR decode on sign-in | Using :8082 | Use :8081 |
| GPS 502 | Aggregator down | Start `gps-aggregator` |
| “Only ride_canister…” | Stale canister IDs | Sync + redeploy payment/ride |
| No drivers | Driver offline / far | Go Online near pickup |

---

## Checklist before the interview

- [ ] One successful local ride today  
- [ ] Fare tests: `cd frontend && npm test`  
- [ ] Can sketch hybrid + authorize/capture from memory  
- [ ] README + ARCHITECTURE + DECISIONS skimmed  
